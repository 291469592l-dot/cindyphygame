// 全站统一学习与游戏数据备份 / 智能合并恢复 / 版本迁移模块
// 覆盖：题库 (mechbank.v2)、课堂工作纸 (hkdse_b4_ws_*)、期末冲刺 (f5_phy_*)、
//       学习时长与日报 (hkdse_phy_studylog_v1)、星墨旅人存档 (inkEightCh1)
(function () {
  'use strict';

  var META_KEY = 'hkdse_phy_backup_meta_v1';
  var SNAP_KEY = 'hkdse_phy_pre_import_snap_v1';
  var SCHEMA_VERSION = 2;

  var MODULES = [
    {
      id: 'bank',
      icon: '🎯',
      name: '牛津物理题库',
      desc: '刷题状态、星标收藏、自动判分领券记录、生词本与阅读难度'
    },
    {
      id: 'worksheets',
      icon: '📝',
      name: '课堂工作纸与手写草稿',
      desc: '46 章填空作答、历史最高分、矢量草稿板笔迹与主题偏好'
    },
    {
      id: 'final',
      icon: '⚡',
      name: '期末真题冲刺',
      desc: '自评掌握度、45 分钟模考最高分与判对记录、复习清单与核验'
    },
    {
      id: 'studylog',
      icon: '📊',
      name: '学习时长与日报',
      desc: '每日有效学习时长、连续打卡天数、12 周热力图与学习足迹'
    },
    {
      id: 'starink',
      icon: '✦',
      name: '星墨旅人游戏存档',
      desc: '旅途进度、角色、星砂装备、召唤券及已领物理券记录'
    }
  ];

  var FINAL_KEYS = [
    'f5_phy_pp_lang_v1',
    'f5_phy_pp_bi_checklist_v1',
    'f5_phy_p1_mastery_v2',
    'f5_phy_p1_verify_v1',
    'f5_phy_exam22'
  ];

  function classifyKey(k) {
    if (k === 'mechbank.v2' || k === 'hkdse_formula_hub_v1') return 'bank';
    if (k && (k.indexOf('hkdse_b4_ws_') === 0 || k === 'cindy.phy.pad.v1' || k === 'cindy.phy.pad.prefs.v1')) return 'worksheets';
    if (FINAL_KEYS.indexOf(k) >= 0) return 'final';
    if (k === 'hkdse_phy_studylog_v1') return 'studylog';
    if (k === 'inkEightCh1') return 'starink';
    return null;
  }

  function safeParse(raw, fallback) {
    if (typeof raw !== 'string' || !raw) return fallback;
    try {
      var v = JSON.parse(raw);
      return v && typeof v === 'object' ? v : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function dateKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function formatDateTime(isoOrTs) {
    if (!isoOrTs) return '从未导出';
    var d = new Date(isoOrTs);
    if (isNaN(d.getTime())) return String(isoOrTs);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ---------- 1. 版本升级自动无损迁移 ----------
  function ensureMigrated() {
    try {
      // mechbank.v1 -> mechbank.v2（仅在 v2 尚无刷题记录且 v1 存在时无损迁移）
      var curBank = safeParse(localStorage.getItem('mechbank.v2'), null);
      var hasCurBank = curBank && curBank.q && Object.keys(curBank.q).length > 0;
      if (!hasCurBank) {
        var oldBankRaw = localStorage.getItem('mechbank.v1');
        var oldBank = safeParse(oldBankRaw, null);
        if (oldBank && oldBank.q && Object.keys(oldBank.q).length > 0) {
          var mergedBank = curBank ? mergeBank(curBank, oldBank) : oldBank;
          localStorage.setItem('mechbank.v2', JSON.stringify(mergedBank));
        }
      }

      // f5_phy_p1_mastery_v1 -> f5_phy_p1_mastery_v2
      if (!localStorage.getItem('f5_phy_p1_mastery_v2')) {
        var oldM = localStorage.getItem('f5_phy_p1_mastery_v1');
        if (oldM && safeParse(oldM, null)) {
          localStorage.setItem('f5_phy_p1_mastery_v2', oldM);
        }
      }
    } catch (_) {}
  }

  // ---------- 2. 数据采集与统计 ----------
  function collectKeys(selectedModules) {
    var allow = null;
    if (Array.isArray(selectedModules)) {
      allow = {};
      selectedModules.forEach(function (m) { allow[m] = true; });
    }
    var out = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        var mod = classifyKey(k);
        if (!mod) continue;
        if (allow && !allow[mod]) continue;
        var val = localStorage.getItem(k);
        if (val !== null) out[k] = val;
      }
    } catch (_) {}
    return out;
  }

  function summarizeKeys(keyMap) {
    keyMap = keyMap || {};
    // bank
    var bank = safeParse(keyMap['mechbank.v2'], {});
    var bq = bank.q || {};
    var bDone = 0, bOk = 0, bFail = 0, bStar = 0, bEarned = 0;
    Object.keys(bq).forEach(function (c) {
      var r = bq[c] || {};
      if (r.s === 1) { bDone++; bOk++; }
      else if (r.s === 2) { bDone++; bFail++; }
      if (r.star) bStar++;
      if (r.auto13 && r.auto13.earned === true) bEarned++;
    });
    var bWb = Object.keys(bank.wb || {}).length;

    // worksheets
    var wsSum = safeParse(keyMap['hkdse_b4_ws_summary_v1'], {});
    var wsChapters = 0, wsFilled = 0, wsScore = 0, wsDataCount = 0;
    Object.keys(wsSum).forEach(function (ch) {
      var s = wsSum[ch] || {};
      if ((s.filled || 0) > 0 || (s.checked || 0) > 0) wsChapters++;
      wsFilled += (s.filled || 0);
      wsScore += (s.score || 0);
    });
    Object.keys(keyMap).forEach(function (k) {
      if (k.indexOf('hkdse_b4_ws_data_') === 0) wsDataCount++;
    });
    if (wsChapters === 0 && wsDataCount > 0) wsChapters = wsDataCount;

    // final
    var fMastery = safeParse(keyMap['f5_phy_p1_mastery_v2'], {});
    var fOk = 0, fNeed = 0;
    Object.keys(fMastery).forEach(function (id) {
      if (fMastery[id] === 'ok') fOk++;
      else if (fMastery[id] === 'err' || fMastery[id] === 'warn') fNeed++;
    });
    var fExam = safeParse(keyMap['f5_phy_exam22'], {});
    var fExamCorrect = Object.keys(fExam.correct || {}).length;
    var fBest = fExam.best || 0;
    var fAttempts = fExam.attempts || 0;
    var fHasAny = FINAL_KEYS.some(function (k) { return keyMap[k] != null; });

    // studylog
    var log = safeParse(keyMap['hkdse_phy_studylog_v1'], {});
    var daysObj = log.days || {};
    var dayKeys = Object.keys(daysObj);
    var totalSec = 0;
    dayKeys.forEach(function (dk) {
      var d = daysObj[dk] || {};
      var sec = d.sec || 0;
      if (!sec && d.items) {
        Object.keys(d.items).forEach(function (id) { sec += (d.items[id].sec || 0); });
      }
      totalSec += sec;
    });

    // starink
    var si = safeParse(keyMap['inkEightCh1'], null);
    var siExists = !!si;
    var siTix = si ? (si.tix || 0) : 0;
    var siKills = si ? (si.kills || 0) : 0;
    var siZone = si ? ((si.z || 0) + 1) : 0;
    var siClaimedQ = si && si.phy && Array.isArray(si.phy.codes) ? si.phy.codes.length : 0;

    return {
      totalKeys: Object.keys(keyMap).filter(function (k) { return !!classifyKey(k); }).length,
      bank: {
        hasData: bDone > 0 || bStar > 0 || bWb > 0 || bEarned > 0,
        done: bDone, ok: bOk, fail: bFail, star: bStar, earned: bEarned, wb: bWb,
        label: bDone || bWb ? ('已练 ' + bDone + ' 题（会做 ' + bOk + '）· 生词 ' + bWb + ' 个') : '暂无记录'
      },
      worksheets: {
        hasData: wsChapters > 0 || wsFilled > 0 || wsDataCount > 0,
        chapters: wsChapters, filled: wsFilled, score: wsScore, dataKeys: wsDataCount,
        label: (wsChapters || wsFilled) ? ('已开 ' + wsChapters + ' 章 · 填 ' + wsFilled + ' 空（答对 ' + wsScore + '）') : '暂无记录'
      },
      final: {
        hasData: fHasAny && (fOk > 0 || fNeed > 0 || fExamCorrect > 0 || fAttempts > 0),
        mastered: fOk, need: fNeed, examCorrect: fExamCorrect, best: fBest, attempts: fAttempts,
        label: (fAttempts || fOk || fExamCorrect) ? ('掌握 ' + fOk + '/48 · 模考最佳 ' + fBest + '/33（判对 ' + fExamCorrect + '）') : '暂无记录'
      },
      studylog: {
        hasData: dayKeys.length > 0 && totalSec > 0,
        days: dayKeys.length, minutes: Math.round(totalSec / 60),
        label: dayKeys.length ? ('累计 ' + dayKeys.length + ' 天 · ' + Math.round(totalSec / 60) + ' 分钟') : '暂无记录'
      },
      starink: {
        hasData: siExists,
        zone: siZone, tix: siTix, kills: siKills, claimedQ: siClaimedQ,
        label: siExists ? ('第 ' + siZone + ' 境 · 召唤券 ' + siTix + ' 张 · 战绩 ' + siKills) : '暂无存档'
      }
    };
  }

  function getActivityScore(summary) {
    summary = summary || summarizeKeys(collectKeys());
    return (summary.bank.done || 0) +
      (summary.worksheets.filled || 0) +
      (summary.final.examCorrect || 0) +
      (summary.starink.kills || 0);
  }

  function loadMeta() {
    return safeParse(localStorage.getItem(META_KEY), {
      lastExportAt: 0,
      lastActivityScore: 0,
      dismissedAt: 0
    });
  }

  function saveMeta(m) {
    try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch (_) {}
  }

  // ---------- 3. 智能合并算法（幂等、保高进度、保领券凭证） ----------
  function uniqArr(a, b) {
    var out = [], seen = {};
    (Array.isArray(a) ? a : []).concat(Array.isArray(b) ? b : []).forEach(function (x) {
      var k = String(x);
      if (!seen[k]) { seen[k] = 1; out.push(x); }
    });
    return out;
  }

  function mergeAuto13(a, b) {
    if (!a) return b ? Object.assign({}, b) : undefined;
    if (!b) return Object.assign({}, a);
    if (a.earned === true && b.earned !== true) {
      return Object.assign({}, a, { attempts: Math.max(a.attempts || 0, b.attempts || 0), until: 0 });
    }
    if (b.earned === true && a.earned !== true) {
      return Object.assign({}, b, { attempts: Math.max(a.attempts || 0, b.attempts || 0), until: 0 });
    }
    if (a.earned === true && b.earned === true) {
      return Object.assign({}, b, a, {
        earned: true,
        attempts: Math.max(a.attempts || 0, b.attempts || 0),
        until: 0
      });
    }
    return Object.assign({}, b, a, {
      attempts: Math.max(a.attempts || 0, b.attempts || 0),
      retry: !!(a.retry || b.retry),
      until: Math.max(a.until || 0, b.until || 0)
    });
  }

  function mergeBank(cur, inc) {
    cur = cur || {};
    inc = inc || {};
    var out = {
      q: {},
      set: Object.assign({}, inc.set || {}, cur.set || {}),
      wb: Object.assign({}, inc.wb || {}, cur.wb || {})
    };
    var codes = uniqArr(Object.keys(cur.q || {}), Object.keys(inc.q || {}));
    codes.forEach(function (code) {
      var a = (cur.q && cur.q[code]) || null;
      var b = (inc.q && inc.q[code]) || null;
      if (!a) { out.q[code] = Object.assign({}, b); return; }
      if (!b) { out.q[code] = Object.assign({}, a); return; }
      var merged = Object.assign({}, b, a);
      var a13 = mergeAuto13(a.auto13, b.auto13);
      if (a13) merged.auto13 = a13;
      if ((a13 && a13.earned === true) || a.s === 1 || b.s === 1) merged.s = 1;
      else if (a.s === 2 || b.s === 2) merged.s = 2;
      if (a.star || b.star) merged.star = true;
      out.q[code] = merged;
    });
    return out;
  }

  function mergeWsSummary(cur, inc) {
    cur = cur || {};
    inc = inc || {};
    var out = {};
    uniqArr(Object.keys(cur), Object.keys(inc)).forEach(function (ch) {
      var a = cur[ch], b = inc[ch];
      if (!a) { out[ch] = Object.assign({}, b); return; }
      if (!b) { out[ch] = Object.assign({}, a); return; }
      var aScore = Number(a.score) || 0, bScore = Number(b.score) || 0;
      var aChk = Number(a.checked) || 0, bChk = Number(b.checked) || 0;
      var aFill = Number(a.filled) || 0, bFill = Number(b.filled) || 0;
      var pick = (bScore > aScore || (bScore === aScore && bChk > aChk) || (bScore === aScore && bChk === aChk && bFill > aFill)) ? b : a;
      out[ch] = Object.assign({}, a, b, pick, {
        filled: Math.max(aFill, bFill),
        total: Math.max(Number(a.total) || 0, Number(b.total) || 0),
        score: Math.max(aScore, bScore),
        checked: Math.max(aChk, bChk),
        updated: String(a.updated || '') >= String(b.updated || '') ? (a.updated || b.updated || '') : b.updated
      });
    });
    return out;
  }

  function mergeWsData(cur, inc) {
    cur = cur || {};
    inc = inc || {};
    var out = Object.assign({}, inc);
    Object.keys(cur).forEach(function (k) {
      var cv = cur[k];
      var iv = inc[k];
      var cNonEmpty = cv != null && String(cv).trim() !== '';
      var iNonEmpty = iv != null && String(iv).trim() !== '';
      if (cNonEmpty) out[k] = cv;
      else if (iNonEmpty) out[k] = iv;
      else if (!(k in out)) out[k] = cv;
    });
    return out;
  }

  function mergeMastery(cur, inc) {
    var rank = { '': 0, err: 1, warn: 2, ok: 3 };
    cur = cur || {};
    inc = inc || {};
    var out = Object.assign({}, inc);
    Object.keys(cur).forEach(function (k) {
      var ra = rank[cur[k]] || 0;
      var rb = rank[inc[k]] || 0;
      out[k] = ra >= rb ? cur[k] : inc[k];
    });
    return out;
  }

  function mergeExam22(cur, inc) {
    cur = cur || {};
    inc = inc || {};
    var wait = Object.assign({}, inc.wait || {});
    Object.keys(cur.wait || {}).forEach(function (k) {
      wait[k] = Math.max(Number(cur.wait[k]) || 0, Number(wait[k]) || 0);
    });
    return Object.assign({}, inc, cur, {
      correct: Object.assign({}, inc.correct || {}, cur.correct || {}),
      wait: wait,
      best: Math.max(Number(cur.best) || 0, Number(inc.best) || 0),
      attempts: Math.max(Number(cur.attempts) || 0, Number(inc.attempts) || 0),
      last: cur.last != null ? cur.last : inc.last
    });
  }

  function mergeChecklist(cur, inc) {
    cur = cur || {};
    inc = inc || {};
    var out = Object.assign({}, inc);
    Object.keys(cur).forEach(function (k) {
      out[k] = !!(cur[k] || inc[k]);
    });
    return out;
  }

  function mergeStudyLog(cur, inc) {
    cur = cur || { v: 1, days: {} };
    inc = inc || { v: 1, days: {} };
    var out = { v: Math.max(cur.v || 1, inc.v || 1), days: {} };
    var allDates = uniqArr(Object.keys(cur.days || {}), Object.keys(inc.days || {}));
    allDates.forEach(function (dk) {
      var a = (cur.days && cur.days[dk]) || null;
      var b = (inc.days && inc.days[dk]) || null;
      if (!a) { out.days[dk] = JSON.parse(JSON.stringify(b)); return; }
      if (!b) { out.days[dk] = JSON.parse(JSON.stringify(a)); return; }
      var items = {};
      var allItems = uniqArr(Object.keys(a.items || {}), Object.keys(b.items || {}));
      allItems.forEach(function (id) {
        var ia = (a.items && a.items[id]) || null;
        var ib = (b.items && b.items[id]) || null;
        if (!ia) { items[id] = JSON.parse(JSON.stringify(ib)); return; }
        if (!ib) { items[id] = JSON.parse(JSON.stringify(ia)); return; }
        var okCodes = uniqArr(ia.okCodes, ib.okCodes);
        var okSet = {};
        okCodes.forEach(function (c) { okSet[c] = 1; });
        var failCodes = uniqArr(ia.failCodes, ib.failCodes).filter(function (c) { return !okSet[c]; });
        items[id] = Object.assign({}, ib, ia, {
          sec: Math.max(ia.sec || 0, ib.sec || 0),
          doneCodes: uniqArr(ia.doneCodes, ib.doneCodes),
          okCodes: okCodes,
          failCodes: failCodes,
          starCodes: uniqArr(ia.starCodes, ib.starCodes),
          wsFilled: Math.max(ia.wsFilled || 0, ib.wsFilled || 0),
          wsTotal: Math.max(ia.wsTotal || 0, ib.wsTotal || 0),
          wsCorrect: Math.max(ia.wsCorrect || 0, ib.wsCorrect || 0),
          wsChecked: Math.max(ia.wsChecked || 0, ib.wsChecked || 0)
        });
      });
      var firstAt = a.firstAt && b.firstAt ? (a.firstAt <= b.firstAt ? a.firstAt : b.firstAt) : (a.firstAt || b.firstAt || '');
      var lastAt = a.lastAt && b.lastAt ? (a.lastAt >= b.lastAt ? a.lastAt : b.lastAt) : (a.lastAt || b.lastAt || '');
      var dayObj = {
        sec: Math.max(a.sec || 0, b.sec || 0),
        words: uniqArr(a.words, b.words),
        items: items
      };
      if (firstAt) dayObj.firstAt = firstAt;
      if (lastAt) dayObj.lastAt = lastAt;
      out.days[dk] = dayObj;
    });
    return out;
  }

  function starInkProgressScore(s) {
    if (!s || typeof s !== 'object') return -1;
    var lvSum = Array.isArray(s.level) ? s.level.reduce(function (acc, v) { return acc + (Number(v) || 0); }, 0) : 0;
    var claimed = s.phy && Array.isArray(s.phy.codes) ? s.phy.codes.length : 0;
    return (Number(s.z) || 0) * 100 + (Number(s.kills) || 0) * 5 +
      (Number(s.trials) || 0) * 10 + lvSum * 2 + (Number(s.tix) || 0) + claimed;
  }

  function mergeStarInk(cur, inc) {
    if (!cur) return JSON.parse(JSON.stringify(inc));
    if (!inc) return JSON.parse(JSON.stringify(cur));
    var base = starInkProgressScore(inc) > starInkProgressScore(cur)
      ? JSON.parse(JSON.stringify(inc))
      : JSON.parse(JSON.stringify(cur));
    var cp = cur.phy || { codes: [], ws: {} };
    var ip = inc.phy || { codes: [], ws: {} };
    var wsMerged = {};
    uniqArr(Object.keys(cp.ws || {}), Object.keys(ip.ws || {})).forEach(function (id) {
      wsMerged[id] = Math.max(Number((cp.ws || {})[id]) || 0, Number((ip.ws || {})[id]) || 0);
    });
    base.phy = {
      codes: uniqArr(cp.codes, ip.codes),
      ws: wsMerged
    };
    if (Array.isArray(cur.redeemed) || Array.isArray(inc.redeemed)) {
      base.redeemed = uniqArr(cur.redeemed, inc.redeemed);
    }
    if (Array.isArray(cur.teacherLogs) || Array.isArray(inc.teacherLogs)) {
      var seenLogs = {}, mergedLogs = [];
      (Array.isArray(cur.teacherLogs) ? cur.teacherLogs : [])
        .concat(Array.isArray(inc.teacherLogs) ? inc.teacherLogs : [])
        .forEach(function (item) {
          if (!item || typeof item !== 'object') return;
          var k = (item.ts || 0) + '|' + (item.n || 0) + '|' + (item.note || '');
          if (!seenLogs[k]) { seenLogs[k] = true; mergedLogs.push(item); }
        });
      mergedLogs.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
      base.teacherLogs = mergedLogs;
    }
    if (Array.isArray(cur.gachaLog) || Array.isArray(inc.gachaLog)) {
      var seenG = {}, mergedG = [];
      (Array.isArray(cur.gachaLog) ? cur.gachaLog : [])
        .concat(Array.isArray(inc.gachaLog) ? inc.gachaLog : [])
        .forEach(function (item) {
          if (!item || typeof item !== 'object') return;
          var k = (item.ts || 0) + '|' + item.i + '|' + (item.k || '') + '|' + (item.p || 0);
          if (!seenG[k]) { seenG[k] = true; mergedG.push(item); }
        });
      mergedG.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
      if (mergedG.length > 200) mergedG = mergedG.slice(-200);
      base.gachaLog = mergedG;
    }
    if (cur.overflowCount || inc.overflowCount) {
      base.overflowCount = Math.max(Number(cur.overflowCount) || 0, Number(inc.overflowCount) || 0);
    }
    return base;
  }

  function mergeKeyValue(k, curRaw, incRaw) {
    if (curRaw == null || curRaw === '') return incRaw;
    if (incRaw == null || incRaw === '') return curRaw;
    if (k === 'mechbank.v2') {
      return JSON.stringify(mergeBank(safeParse(curRaw, {}), safeParse(incRaw, {})));
    }
    if (k === 'hkdse_formula_hub_v1') {
      var fhA = safeParse(curRaw, {}), fhB = safeParse(incRaw, {});
      return JSON.stringify({
        fMark: Object.assign({}, fhB.fMark || {}, fhA.fMark || {}),
        hunt: Object.assign({}, fhB.hunt || {}, fhA.hunt || {}),
        em: Object.assign({}, fhB.em || {}, fhA.em || {})
      });
    }
    if (k === 'hkdse_b4_ws_summary_v1') {
      return JSON.stringify(mergeWsSummary(safeParse(curRaw, {}), safeParse(incRaw, {})));
    }
    if (k.indexOf('hkdse_b4_ws_data_') === 0) {
      return JSON.stringify(mergeWsData(safeParse(curRaw, {}), safeParse(incRaw, {})));
    }
    if (k === 'cindy.phy.pad.v1') {
      var pA = safeParse(curRaw, {}), pB = safeParse(incRaw, {}), pOut = Object.assign({}, pB);
      Object.keys(pA).forEach(function (pid) {
        if (!pOut[pid] || ((pA[pid] && pA[pid].t) || 0) >= ((pOut[pid] && pOut[pid].t) || 0)) pOut[pid] = pA[pid];
      });
      return JSON.stringify(pOut);
    }
    if (k === 'f5_phy_p1_mastery_v2') {
      return JSON.stringify(mergeMastery(safeParse(curRaw, {}), safeParse(incRaw, {})));
    }
    if (k === 'f5_phy_exam22') {
      return JSON.stringify(mergeExam22(safeParse(curRaw, {}), safeParse(incRaw, {})));
    }
    if (k === 'f5_phy_pp_bi_checklist_v1') {
      return JSON.stringify(mergeChecklist(safeParse(curRaw, {}), safeParse(incRaw, {})));
    }
    if (k === 'f5_phy_p1_verify_v1') {
      var cv = safeParse(curRaw, null), iv = safeParse(incRaw, null);
      if (cv && iv) return JSON.stringify(Object.assign({}, iv, cv));
      return curRaw || incRaw;
    }
    if (k === 'hkdse_phy_studylog_v1') {
      return JSON.stringify(mergeStudyLog(safeParse(curRaw, {}), safeParse(incRaw, {})));
    }
    if (k === 'inkEightCh1') {
      return JSON.stringify(mergeStarInk(safeParse(curRaw, null), safeParse(incRaw, null)));
    }
    // 偏好类字符串 key（语言、主题等）：保留本机已有偏好
    return curRaw || incRaw;
  }

  // ---------- 4. 导出 / 解析 / 应用 / 撤销 ----------
  function buildPayload(selectedModules) {
    var keys = collectKeys(selectedModules);
    var summary = summarizeKeys(keys);
    return {
      schemaVersion: SCHEMA_VERSION,
      app: 'cindyphygame',
      exportedAt: new Date().toISOString(),
      origin: location.origin || '',
      summary: summary,
      keys: keys
    };
  }

  function exportJSON(selectedModules) {
    var payload = buildPayload(selectedModules);
    var text = JSON.stringify(payload, null, 2);
    var blob = new Blob([text], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'cindyphy-backup-' + dateKey(new Date()) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);

    var meta = loadMeta();
    meta.lastExportAt = Date.now();
    meta.lastActivityScore = getActivityScore(payload.summary);
    meta.dismissedAt = 0;
    saveMeta(meta);
    return payload;
  }

  function parseBackupText(text) {
    var obj = JSON.parse(text);
    if (!obj || typeof obj !== 'object') throw new Error('无效的 JSON 文件');
    // 兼容标准格式 { keys: {...} }，也兼容误导入纯单模块对象
    var keys = obj.keys;
    if (!keys || typeof keys !== 'object') {
      throw new Error('缺少 keys 字段，请选择本网站导出的 JSON 备份文件');
    }
    var validKeys = {};
    var count = 0;
    Object.keys(keys).forEach(function (k) {
      if (classifyKey(k) && typeof keys[k] === 'string') {
        validKeys[k] = keys[k];
        count++;
      }
    });
    if (count === 0) {
      throw new Error('备份文件中未检测到有效的学习或游戏记录');
    }
    return {
      schemaVersion: obj.schemaVersion || 1,
      exportedAt: obj.exportedAt || '',
      keys: validKeys,
      summary: summarizeKeys(validKeys)
    };
  }

  function savePreImportSnapshot() {
    try {
      var snap = { savedAt: new Date().toISOString(), keys: collectKeys() };
      sessionStorage.setItem(SNAP_KEY, JSON.stringify(snap));
    } catch (_) {}
  }

  function hasUndoSnapshot() {
    try { return !!sessionStorage.getItem(SNAP_KEY); } catch (_) { return false; }
  }

  function undoLastImport() {
    try {
      var raw = sessionStorage.getItem(SNAP_KEY);
      if (!raw) return false;
      var snap = JSON.parse(raw);
      if (!snap || !snap.keys) return false;
      // 清除当前已识别的 key 再恢复快照
      var curKeys = Object.keys(collectKeys());
      curKeys.forEach(function (k) { localStorage.removeItem(k); });
      Object.keys(snap.keys).forEach(function (k) {
        if (classifyKey(k)) localStorage.setItem(k, snap.keys[k]);
      });
      sessionStorage.removeItem(SNAP_KEY);
      return true;
    } catch (_) {
      return false;
    }
  }

  function applyBackup(parsed, options) {
    options = options || {};
    var mode = options.mode === 'overwrite' ? 'overwrite' : 'merge';
    var allow = {};
    var mods = Array.isArray(options.modules) && options.modules.length
      ? options.modules
      : MODULES.map(function (m) { return m.id; });
    mods.forEach(function (m) { allow[m] = true; });

    savePreImportSnapshot();

    var appliedCount = 0;
    if (mode === 'overwrite') {
      // 覆盖模式下：先移除所选模块在本地的旧 key，再写入备份中的 key
      var existing = Object.keys(collectKeys());
      existing.forEach(function (k) {
        var mod = classifyKey(k);
        if (mod && allow[mod]) localStorage.removeItem(k);
      });
      Object.keys(parsed.keys).forEach(function (k) {
        var mod = classifyKey(k);
        if (!mod || !allow[mod]) return;
        localStorage.setItem(k, parsed.keys[k]);
        appliedCount++;
      });
    } else {
      Object.keys(parsed.keys).forEach(function (k) {
        var mod = classifyKey(k);
        if (!mod || !allow[mod]) return;
        var curRaw = localStorage.getItem(k);
        var nextRaw = mergeKeyValue(k, curRaw, parsed.keys[k]);
        localStorage.setItem(k, nextRaw);
        appliedCount++;
      });
    }

    // 同步刷新备份提示基线（导入恢复本身视为已知进度）
    var meta = loadMeta();
    meta.lastActivityScore = getActivityScore();
    saveMeta(meta);

    return { appliedCount: appliedCount, mode: mode };
  }

  // ---------- 5. 备份提醒判断 ----------
  function shouldRemindBackup() {
    var summary = summarizeKeys(collectKeys());
    var score = getActivityScore(summary);
    if (score < 15) return null;
    var meta = loadMeta();
    var now = Date.now();
    if (meta.dismissedAt && (now - meta.dismissedAt) < 24 * 3600 * 1000) return null;

    var delta = score - (meta.lastActivityScore || 0);
    var daysSince = meta.lastExportAt ? Math.floor((now - meta.lastExportAt) / (24 * 3600 * 1000)) : -1;

    if (!meta.lastExportAt && score >= 20) {
      return {
        reason: '你已累计完成不少学习与探索进度（尚未导出过备份），建议一键保存 JSON 备份文件防丢失。',
        score: score, delta: delta, daysSince: daysSince
      };
    }
    if (meta.lastExportAt && delta >= 20) {
      return {
        reason: '距离上次备份又新增了较多刷题/填空记录（上次备份：' + formatDateTime(meta.lastExportAt) + '），建议顺手存一份新备份。',
        score: score, delta: delta, daysSince: daysSince
      };
    }
    if (meta.lastExportAt && daysSince >= 7 && delta > 0) {
      return {
        reason: '距离上次备份已过 ' + daysSince + ' 天且有新进度，建议一键导出最新备份。',
        score: score, delta: delta, daysSince: daysSince
      };
    }
    return null;
  }

  function dismissReminder() {
    var meta = loadMeta();
    meta.dismissedAt = Date.now();
    saveMeta(meta);
  }

  // ---------- 6. 弹窗与提示条 UI ----------
  function injectStyles() {
    if (document.getElementById('phy-bak-style')) return;
    var st = document.createElement('style');
    st.id = 'phy-bak-style';
    st.textContent =
      '.phy-bak-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;' +
      'background:linear-gradient(135deg,#fffbeb,#eff6ff);border:1px solid #bfdbfe;border-radius:14px;' +
      'padding:12px 16px;margin:14px 0 6px;color:#1e293b;font-size:13.5px;box-shadow:0 4px 14px -8px rgba(37,99,235,.2)}' +
      '.phy-bak-banner .bb-txt{flex:1;min-width:220px;line-height:1.55}' +
      '.phy-bak-banner .bb-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
      '.phy-bak-overlay{position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.56);backdrop-filter:blur(4px);' +
      'display:flex;align-items:center;justify-content:center;padding:16px;font-family:"Microsoft YaHei","PingFang SC",-apple-system,sans-serif}' +
      '.phy-bak-modal{background:#fff;color:#15202b;border-radius:18px;width:100%;max-width:640px;max-height:90vh;' +
      'overflow:auto;box-shadow:0 24px 60px -15px rgba(15,23,42,.45);border:1px solid #e2e8f0;padding:22px 24px;text-align:left}' +
      '.phy-bak-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px}' +
      '.phy-bak-head h2{margin:0;font-size:19px;color:#0f172a;display:flex;align-items:center;gap:8px}' +
      '.phy-bak-close{border:1px solid #e2e8f0;background:#f8fafc;color:#475569;border-radius:9px;width:32px;height:32px;font-size:17px;cursor:pointer;line-height:1}' +
      '.phy-bak-close:hover{background:#eef2f6;color:#0f172a}' +
      '.phy-bak-sub{margin:0 0 14px;font-size:13px;color:#64748b;line-height:1.6}' +
      '.phy-bak-meta{font-size:12.5px;color:#0f766e;background:#f0fdfa;border:1px solid #ccfbf1;border-radius:10px;padding:8px 12px;margin-bottom:14px}' +
      '.phy-bak-list{display:flex;flex-direction:column;gap:8px;margin-bottom:16px}' +
      '.phy-bak-row{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:10px 12px;' +
      'border:1px solid #e2e8f0;border-radius:11px;background:#f8fafc;font-size:13px}' +
      '.phy-bak-row b{display:block;color:#0f172a;font-size:13.5px}' +
      '.phy-bak-row small{color:#64748b;font-size:12px}' +
      '.phy-bak-row .val{font-weight:600;color:#1d4ed8;text-align:right;white-space:nowrap}' +
      '.phy-bak-row .val.empty{color:#94a3b8;font-weight:400}' +
      '.phy-bak-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px}' +
      '.phy-bak-btn{border:1px solid #cbd5e1;background:#fff;color:#1e293b;border-radius:10px;padding:8px 14px;font-size:13.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px;transition:.15s}' +
      '.phy-bak-btn:hover{border-color:#93c5fd;background:#f8fbff}' +
      '.phy-bak-btn.primary{background:#2563eb;border-color:#2563eb;color:#fff}' +
      '.phy-bak-btn.primary:hover{background:#1d4ed8}' +
      '.phy-bak-btn.teal{background:#0d9488;border-color:#0d9488;color:#fff}' +
      '.phy-bak-btn.teal:hover{background:#0f766e}' +
      '.phy-bak-btn.danger{border-color:#fecdd3;color:#be123c;background:#fff1f2}' +
      '.phy-bak-btn.danger:hover{background:#ffe4e6}' +
      '.phy-bak-import-box{border:1px solid #bfdbfe;background:#f8fbff;border-radius:12px;padding:14px;margin:12px 0}' +
      '.phy-bak-import-box h3{margin:0 0 8px;font-size:14.5px;color:#1e3a8a}' +
      '.phy-bak-checks{display:flex;flex-direction:column;gap:7px;margin:10px 0}' +
      '.phy-bak-check{display:flex;align-items:center;gap:8px;font-size:13px;background:#fff;border:1px solid #dbeafe;border-radius:9px;padding:8px 10px;cursor:pointer}' +
      '.phy-bak-check input{width:16px;height:16px;accent-color:#2563eb;cursor:pointer}' +
      '.phy-bak-check .c-info{flex:1}' +
      '.phy-bak-check .c-info b{font-size:13px;color:#0f172a}' +
      '.phy-bak-check .c-info span{display:block;font-size:12px;color:#475569}' +
      '.phy-bak-modes{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0 12px}' +
      '.phy-bak-mode{flex:1;min-width:200px;border:1px solid #cbd5e1;background:#fff;border-radius:10px;padding:9px 11px;cursor:pointer;display:flex;gap:8px;align-items:flex-start;font-size:12.5px;color:#334155}' +
      '.phy-bak-mode.on{border-color:#2563eb;background:#eff6ff}' +
      '.phy-bak-mode b{display:block;color:#0f172a;font-size:13px;margin-bottom:2px}' +
      '.phy-bak-danger{margin-top:14px;border-top:1px dashed #e2e8f0;padding-top:10px;font-size:12.5px;color:#64748b}' +
      '.phy-bak-danger summary{cursor:pointer;color:#94a3b8;user-select:none}' +
      '.phy-bak-danger-body{margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
      '.phy-bak-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:10001;' +
      'background:#0f172a;color:#fff;padding:10px 18px;border-radius:999px;font-size:13.5px;' +
      'box-shadow:0 12px 30px -10px rgba(0,0,0,.5);font-family:"Microsoft YaHei","PingFang SC",sans-serif}';
    document.head.appendChild(st);
  }

  function showToast(msg) {
    injectStyles();
    var old = document.getElementById('phy-bak-toast');
    if (old) old.remove();
    var el = document.createElement('div');
    el.id = 'phy-bak-toast';
    el.className = 'phy-bak-toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.remove(); }, 2800);
  }

  function openModal(opts) {
    opts = opts || {};
    injectStyles();
    var existing = document.getElementById('phy-bak-overlay');
    if (existing) existing.remove();

    var overlay = document.createElement('div');
    overlay.id = 'phy-bak-overlay';
    overlay.className = 'phy-bak-overlay';

    var pendingParsed = opts.initialParsed || null;
    var importMode = 'merge';

    function close() {
      if (overlay.parentNode) overlay.remove();
      document.removeEventListener('keydown', onEsc);
    }
    function onEsc(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onEsc);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });

    function renderModal() {
      var curSummary = summarizeKeys(collectKeys());
      var meta = loadMeta();
      var canUndo = hasUndoSnapshot();

      var h = '<div class="phy-bak-modal" role="dialog" aria-modal="true" aria-label="学习与游戏进度备份恢复">';
      h += '<div class="phy-bak-head"><h2>💾 进度备份与恢复</h2><button type="button" class="phy-bak-close" id="pb-close" title="关闭">✕</button></div>';
      h += '<p class="phy-bak-sub">全站所有数据（题库、46 章工作纸、期末冲刺、学习日报及《星墨旅人》存档）可一键打包导出为 JSON 文件；版本升级、清理浏览器或换设备后随时无损合并恢复。</p>';
      h += '<div class="phy-bak-meta">🕒 上次导出备份：<strong>' + esc(formatDateTime(meta.lastExportAt)) + '</strong> · 本机已识别 ' + curSummary.totalKeys + ' 项存档数据</div>';

      h += '<div class="phy-bak-list">';
      MODULES.forEach(function (m) {
        var st = curSummary[m.id];
        h += '<div class="phy-bak-row"><div><b>' + m.icon + ' ' + esc(m.name) + '</b><small>' + esc(m.desc) + '</small></div>' +
             '<div class="val' + (st.hasData ? '' : ' empty') + '">' + esc(st.label) + '</div></div>';
      });
      h += '</div>';

      h += '<div class="phy-bak-actions">';
      h += '<button type="button" class="phy-bak-btn primary" id="pb-export">💾 导出全部进度 (JSON)</button>';
      h += '<label class="phy-bak-btn teal" style="cursor:pointer">📂 选择备份文件恢复<input id="pb-file" type="file" accept=".json,application/json" style="display:none"></label>';
      if (canUndo) {
        h += '<button type="button" class="phy-bak-btn" id="pb-undo">↩ 撤销刚才的导入</button>';
      }
      h += '</div>';

      if (pendingParsed) {
        var ps = pendingParsed.summary;
        h += '<div class="phy-bak-import-box">';
        h += '<h3>📦 已读取备份文件（导出于 ' + esc(formatDateTime(pendingParsed.exportedAt)) + '）</h3>';
        h += '<div style="font-size:12.5px;color:#475569;margin-bottom:6px">请勾选需要恢复的模块：</div>';
        h += '<div class="phy-bak-checks">';
        MODULES.forEach(function (m) {
          var st = ps[m.id];
          var checked = st.hasData ? ' checked' : '';
          var disabled = st.hasData ? '' : ' disabled';
          h += '<label class="phy-bak-check" style="' + (st.hasData ? '' : 'opacity:.55') + '">' +
               '<input type="checkbox" class="pb-mod-chk" value="' + m.id + '"' + checked + disabled + '>' +
               '<div class="c-info"><b>' + m.icon + ' ' + esc(m.name) + '</b>' +
               '<span>备份内容：' + esc(st.label) + '</span></div></label>';
        });
        h += '</div>';

        h += '<div class="phy-bak-modes">';
        h += '<label class="phy-bak-mode' + (importMode === 'merge' ? ' on' : '') + '">' +
             '<input type="radio" name="pb-mode" value="merge"' + (importMode === 'merge' ? ' checked' : '') + '>' +
             '<div><b>✨ 智能合并（推荐）</b>保留两边更高的刷题/工作纸/领券进度，生词本与学习日报自动并集，不冲掉新做记录。</div></label>';
        h += '<label class="phy-bak-mode' + (importMode === 'overwrite' ? ' on' : '') + '">' +
             '<input type="radio" name="pb-mode" value="overwrite"' + (importMode === 'overwrite' ? ' checked' : '') + '>' +
             '<div><b>🔄 完全覆盖所选模块</b>用备份文件精确还原所选模块（适合回滚到旧档或重置设备）。</div></label>';
        h += '</div>';

        h += '<div class="phy-bak-actions" style="margin-bottom:0">';
        h += '<button type="button" class="phy-bak-btn primary" id="pb-apply">✅ 确认恢复所选进度</button>';
        h += '<button type="button" class="phy-bak-btn" id="pb-cancel-imp">取消</button>';
        h += '</div>';
        h += '</div>';
      }

      if (!opts.hideDanger) {
        h += '<details class="phy-bak-danger"><summary>⚠️ 危险操作：重置/清空部分本机记录（清空前建议先导出备份）</summary>';
        h += '<div class="phy-bak-danger-body">';
        h += '<button type="button" class="phy-bak-btn danger" id="pb-clear-bank">清空题库与生词本记录</button>';
        h += '<button type="button" class="phy-bak-btn danger" id="pb-clear-log">仅清空时长与日报记录</button>';
        h += '</div></details>';
      }

      h += '</div>';
      overlay.innerHTML = h;

      overlay.querySelector('#pb-close').addEventListener('click', close);

      overlay.querySelector('#pb-export').addEventListener('click', function () {
        exportJSON();
        showToast('已导出全量进度备份 JSON（含星墨旅人存档）！');
        renderModal();
        refreshReminderBanner();
      });

      var undoBtn = overlay.querySelector('#pb-undo');
      if (undoBtn) {
        undoBtn.addEventListener('click', function () {
          if (!confirm('确认撤销刚才的导入，恢复到导入前的本机状态？')) return;
          if (undoLastImport()) {
            showToast('已恢复到导入前状态，正在刷新页面…');
            setTimeout(function () { location.reload(); }, 600);
          } else {
            alert('未找到可撤销的快照。');
          }
        });
      }

      overlay.querySelector('#pb-file').addEventListener('change', function () {
        var f = this.files && this.files[0];
        if (!f) return;
        this.value = '';
        var reader = new FileReader();
        reader.onload = function () {
          try {
            pendingParsed = parseBackupText(reader.result);
            importMode = 'merge';
            renderModal();
          } catch (err) {
            alert('无法解析备份文件：' + (err && err.message ? err.message : '格式不正确'));
          }
        };
        reader.readAsText(f);
      });

      if (pendingParsed) {
        overlay.querySelectorAll('input[name="pb-mode"]').forEach(function (r) {
          r.addEventListener('change', function () {
            importMode = this.value;
            overlay.querySelectorAll('.phy-bak-mode').forEach(function (box) {
              box.classList.toggle('on', box.querySelector('input').value === importMode);
            });
          });
        });

        overlay.querySelector('#pb-cancel-imp').addEventListener('click', function () {
          pendingParsed = null;
          renderModal();
        });

        overlay.querySelector('#pb-apply').addEventListener('click', function () {
          var chosen = [];
          overlay.querySelectorAll('.pb-mod-chk:checked').forEach(function (c) { chosen.push(c.value); });
          if (!chosen.length) { alert('请至少勾选一个要恢复的模块。'); return; }
          var modeText = importMode === 'overwrite' ? '完全覆盖' : '智能合并';
          if (!confirm('确认以「' + modeText + '」方式恢复所选的 ' + chosen.length + ' 个模块？（导入前会自动保留本次会话的撤销快照）')) return;
          applyBackup(pendingParsed, { mode: importMode, modules: chosen });
          showToast('备份已成功恢复（' + modeText + '），正在刷新页面…');
          if (typeof opts.onApplied === 'function') {
            setTimeout(function () { opts.onApplied(); }, 500);
          } else {
            setTimeout(function () { location.reload(); }, 650);
          }
        });
      }

      var cbBtn = overlay.querySelector('#pb-clear-bank');
      if (cbBtn) {
        cbBtn.addEventListener('click', function () {
          if (!confirm('确定要清空全 9 册题库练习记录与生词本吗？（工作纸、学习日报和星墨旅人存档会保留；建议清空前先导出备份）')) return;
          savePreImportSnapshot();
          localStorage.removeItem('mechbank.v2');
          showToast('已清空题库记录，正在刷新…');
          setTimeout(function () { location.reload(); }, 550);
        });
      }

      var clBtn = overlay.querySelector('#pb-clear-log');
      if (clBtn) {
        clBtn.addEventListener('click', function () {
          if (!confirm('确定要清空学习时长和日报/周报记录吗？（题库、工作纸与星墨旅人存档会保留）')) return;
          savePreImportSnapshot();
          localStorage.removeItem('hkdse_phy_studylog_v1');
          showToast('已清空学习时长记录，正在刷新…');
          setTimeout(function () { location.reload(); }, 550);
        });
      }
    }

    document.body.appendChild(overlay);
    renderModal();
  }

  var reminderHost = null;
  function refreshReminderBanner() {
    if (!reminderHost) return;
    var info = shouldRemindBackup();
    if (!info) {
      reminderHost.innerHTML = '';
      reminderHost.style.display = 'none';
      return;
    }
    injectStyles();
    reminderHost.style.display = '';
    reminderHost.innerHTML =
      '<div class="phy-bak-banner">' +
        '<div class="bb-txt">🛡️ <strong>升级防丢提醒：</strong>' + esc(info.reason) + '</div>' +
        '<div class="bb-acts">' +
          '<button type="button" class="phy-bak-btn primary" id="pb-rem-export" style="padding:5px 12px;font-size:12.5px">💾 一键保存备份</button>' +
          '<button type="button" class="phy-bak-btn" id="pb-rem-open" style="padding:5px 10px;font-size:12.5px">管理 / 恢复</button>' +
          '<button type="button" class="phy-bak-btn" id="pb-rem-later" style="padding:5px 10px;font-size:12.5px;color:#64748b">稍后</button>' +
        '</div>' +
      '</div>';
    reminderHost.querySelector('#pb-rem-export').addEventListener('click', function () {
      exportJSON();
      showToast('已导出全量进度备份 JSON！');
      refreshReminderBanner();
    });
    reminderHost.querySelector('#pb-rem-open').addEventListener('click', function () { openModal(); });
    reminderHost.querySelector('#pb-rem-later').addEventListener('click', function () {
      dismissReminder();
      refreshReminderBanner();
    });
  }

  function mountReminder(el) {
    reminderHost = el;
    refreshReminderBanner();
  }

  // 加载时立即执行一次无损旧版本 key 迁移检查
  ensureMigrated();

  window.PHY_BACKUP = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    MODULES: MODULES,
    classifyKey: classifyKey,
    ensureMigrated: ensureMigrated,
    collectKeys: collectKeys,
    summarizeKeys: summarizeKeys,
    buildPayload: buildPayload,
    exportJSON: exportJSON,
    parseBackupText: parseBackupText,
    applyBackup: applyBackup,
    undoLastImport: undoLastImport,
    hasUndoSnapshot: hasUndoSnapshot,
    shouldRemindBackup: shouldRemindBackup,
    dismissReminder: dismissReminder,
    openModal: openModal,
    mountReminder: mountReminder,
    _mergeKeyValue: mergeKeyValue
  };
})();
