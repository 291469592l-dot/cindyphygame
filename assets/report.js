// 学习统计、鼓励式日报与周报渲染引擎
(function () {
  var S = window.STUDY;
  var MB = window.MB;
  function esc(s) { return MB.esc(s); }

  var WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  var state = {
    tab: 'daily',
    date: S.dateKey(new Date()),
    weekOffset: 0 // 0 = 本周, -1 = 上周 ...
  };

  var toastEl = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove('on'); }, 1800);
  }

  function parseDateKey(dk) {
    var parts = dk.split('-');
    return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  }

  function shiftDate(dk, delta) {
    var d = parseDateKey(dk);
    d.setDate(d.getDate() + delta);
    return S.dateKey(d);
  }

  function getMondayOfWeek(offsetWeeks) {
    var d = new Date();
    var day = d.getDay(); // 0=Sun..6=Sat
    var diff = (day === 0 ? -6 : 1 - day) + (offsetWeeks || 0) * 7;
    d.setDate(d.getDate() + diff);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function formatDateCN(dk) {
    var d = parseDateKey(dk);
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日（' + WEEKDAYS[d.getDay()] + '）';
  }

  function summarizeDay(day) {
    if (!day) {
      return {
        totalSec: 0, qbSec: 0, wsSec: 0, vocabSec: 0,
        doneCount: 0, okCount: 0, failCount: 0, starCount: 0,
        wsFilled: 0, wsChecked: 0, wsCorrect: 0, wsChapters: 0, qbChapters: 0,
        wordsCount: 0, items: [], words: [], firstAt: '', lastAt: '', sessions: 0
      };
    }
    var itemsArr = Object.keys(day.items || {}).map(function (k) {
      return Object.assign({ id: k }, day.items[k]);
    });
    itemsArr.sort(function (a, b) { return (b.sec || 0) - (a.sec || 0); });

    var doneSet = {}, okSet = {}, failSet = {}, starSet = {};
    var wsFilled = 0, wsChecked = 0, wsCorrect = 0, wsCh = 0, qbCh = 0;

    itemsArr.forEach(function (it) {
      if (it.kind === 'qb') {
        qbCh++;
        (it.doneCodes || []).forEach(function (c) { doneSet[c] = 1; });
        (it.okCodes || []).forEach(function (c) { okSet[c] = 1; });
        (it.failCodes || []).forEach(function (c) { failSet[c] = 1; });
        (it.starCodes || []).forEach(function (c) { starSet[c] = 1; });
      } else if (it.kind === 'ws') {
        wsCh++;
        wsFilled += (it.wsFilled || 0);
        wsChecked += (it.wsChecked || 0);
        wsCorrect += (it.wsCorrect || 0);
      }
    });

    return {
      totalSec: S.dayTotalSec(day),
      qbSec: day.qbSec || 0,
      wsSec: day.wsSec || 0,
      vocabSec: day.vocabSec || 0,
      doneCount: Object.keys(doneSet).length,
      okCount: Object.keys(okSet).length,
      failCount: Object.keys(failSet).length,
      starCount: Object.keys(starSet).length,
      wsFilled: wsFilled,
      wsChecked: wsChecked,
      wsCorrect: wsCorrect,
      wsChapters: wsCh,
      qbChapters: qbCh,
      wordsCount: (day.words || []).length,
      words: day.words || [],
      items: itemsArr,
      firstAt: day.firstAt || '',
      lastAt: day.lastAt || '',
      sessions: day.sessions || 0
    };
  }

  function buildDailyEncouragement(dk, sum, streak) {
    var mins = Math.round(sum.totalSec / 60);
    var hasWork = sum.totalSec >= 10 || sum.items.length > 0 || sum.wordsCount > 0;
    var badge, headline, lead, points = [], nextTip = '';

    if (!hasWork) {
      var isToday = dk === S.dateKey(new Date());
      return {
        badge: isToday ? '🌱 准备出发' : '🌙 休息充电日',
        headline: isToday ? '今天还没开始打卡，随时翻开一页都是好开始！' : '这一天给自己放了个小假，劳逸结合同样重要',
        lead: isToday
          ? '学习不需要一开始就拉满节奏——先花 5 分钟填一小节工作纸，或者随手刷 3 道选择题热热身，系统就会自动帮你记下今天的成长。'
          : '适当的停顿能让大脑把之前学过的物理概念沉淀下来。休息好了，随时可以继续稳步向前！',
        points: [],
        nextTip: '💡 小建议：点左上角「返回总控台」，挑一章你最感兴趣的物理话题，先看 1 节工作纸或抽 1 道随机题热身吧！'
      };
    }

    if (mins >= 90) {
      badge = '🏆 超级专注日';
      headline = '太了不起了！你今天深度投入了 ' + S.formatMin(sum.totalSec) + '！';
      lead = '这种沉下心来啃硬骨头的劲头非常难得。你不仅在刷题和理解概念上迈出了扎实的一大步，更在锻炼 HKDSE 考场最稀缺的持久专注力——记得站起来伸个懒腰、喝口水犒劳自己！';
    } else if (mins >= 45) {
      badge = '🔥 高效进阶日';
      headline = '闪闪发光的一天！专注学习 ' + S.formatMin(sum.totalSec) + '，进步看得见！';
      lead = '你今天把时间花在了刀刃上。物理最看重“理解概念 + 动手练题”的双向印证，你正在用稳健的节奏把一个个知识点真正变成自己的底气。';
    } else if (mins >= 15) {
      badge = '✨ 扎实成长日';
      headline = '稳步推进的一天！有效学习 ' + S.formatMin(sum.totalSec) + '，为你点赞！';
      lead = '每天稳稳推进一点点，比考前熬夜突击有效十倍。你今天依然保持着清晰的复习节奏，每一道认真思考过的题都在悄悄帮你加分。';
    } else {
      badge = '🌱 轻量打卡日';
      headline = '碎片时间也没白费！今天打卡学习了 ' + S.formatMin(sum.totalSec) + '！';
      lead = '最厉害的学习者不是每天都学到精疲力竭，而是哪怕再忙也会翻开看两眼、不断线。你今天守住了学习手感，这本身就非常值得肯定！';
    }

    // 个性化亮点拆解
    if (sum.items.length > 0) {
      var topNames = sum.items.slice(0, 3).map(function (it) {
        return (it.bookTitle ? ('《' + it.bookTitle + '》') : '') + it.chTitle;
      });
      points.push('📚 今日探索了 ' + sum.items.length + ' 个学习模块，重点投入在 ' + topNames.join('、') + (sum.items.length > 3 ? ' 等内容' : '') + '。');
    }
    if (sum.doneCount > 0) {
      var rate = Math.round(sum.okCount / sum.doneCount * 100);
      var qMsg = '🎯 题库共练习 ' + sum.doneCount + ' 题，标记「我会做」' + sum.okCount + ' 题（掌握率 ' + rate + '%）';
      if (sum.failCount > 0) qMsg += '；标出 ' + sum.failCount + ' 道「还不会」，提前发现盲区就是最大的赚到！';
      else qMsg += '，状态非常稳！';
      points.push(qMsg);
    }
    if (sum.wsFilled > 0 || sum.wsChapters > 0) {
      var wsMsg = '📝 学习了 ' + sum.wsChapters + ' 章互动课堂工作纸';
      if (sum.wsFilled > 0) wsMsg += '，累计完成 ' + sum.wsFilled + ' 处概念填空';
      if (sum.wsChecked > 0) wsMsg += '（核对正确 ' + sum.wsCorrect + '/' + sum.wsChecked + '）';
      wsMsg += '，概念根基越打越牢！';
      points.push(wsMsg);
    }
    if (sum.wordsCount > 0) {
      points.push('📖 顺手收集了 ' + sum.wordsCount + ' 个新物理词汇进生词本，英文审题速度又快了一点！');
    }
    if (streak >= 2) {
      points.push('🔥 已经连续学习打卡 ' + streak + ' 天，坚持的复利正在悄悄发力！');
    }

    if (sum.failCount > 0) {
      nextTip = '💡 明日轻目标：可以花 5 分钟把今天标记「还不会」的 ' + sum.failCount + ' 道题再看一遍，或者点题目页的「📝 本章工作纸」重温对应概念。';
    } else if (sum.wsChapters > 0 && sum.qbChapters === 0) {
      nextTip = '💡 下一步建议：今天把工作纸概念理顺得很棒！下次点工作纸右上角的「🎯 本章题库」，刷几道 MC 题立刻把知识焊牢。';
    } else if (sum.qbChapters > 0 && sum.wsChapters === 0) {
      nextTip = '💡 下一步建议：刷题手感很不错！遇到公式或定义拿不准时，随时点做题页顶部的「📝 本章工作纸」快速查漏补缺。';
    } else {
      nextTip = '💡 下一步建议：学（工作纸）与练（题库）配合得刚刚好！保持这个舒服的节奏，明天继续轻松打卡吧。';
    }

    return { badge: badge, headline: headline, lead: lead, points: points, nextTip: nextTip };
  }

  function buildDailyCopyText(dk, sum, enc, streak) {
    var lines = [];
    lines.push('📘 HKDSE 牛津物理 · 学习日报（' + formatDateCN(dk) + '）');
    lines.push('━━━━━━━━━━━━━━━━━━');
    lines.push(enc.badge + '  ' + enc.headline);
    lines.push('');
    lines.push('⏱ 有效学习总时长：' + S.formatMin(sum.totalSec));
    if (sum.qbSec) lines.push('  · 🎯 题库刷题：' + S.formatMin(sum.qbSec));
    if (sum.wsSec) lines.push('  · 📝 工作纸学习：' + S.formatMin(sum.wsSec));
    if (sum.vocabSec) lines.push('  · 📖 词汇复习：' + S.formatMin(sum.vocabSec));
    if (sum.firstAt && sum.lastAt) lines.push('🕒 学习时段：' + sum.firstAt + ' – ' + sum.lastAt);
    if (streak >= 1) lines.push('🔥 连续学习打卡：' + streak + ' 天');
    lines.push('');
    if (sum.items.length) {
      lines.push('📌 今日学习内容：');
      sum.items.forEach(function (it, idx) {
        var tag = it.kind==='exam'?'[期末]':it.kind === 'ws' ? '[工作纸]' : (it.kind === 'vocab' ? '[词汇]' : '[题库]');
        var extra = [];
        if (it.sec) extra.push(S.formatMin(it.sec));
        if (it.kind === 'qb' && (it.doneCodes || []).length) extra.push('练 ' + it.doneCodes.length + ' 题 / 会做 ' + (it.okCodes || []).length);
        if (it.kind === 'ws' && it.wsFilled) extra.push('填 ' + it.wsFilled + ' 空');
        lines.push('  ' + (idx + 1) + '. ' + tag + ' ' + (it.bookTitle ? it.bookTitle + ' · ' : '') + it.chTitle + (extra.length ? '（' + extra.join(' · ') + '）' : ''));
      });
      lines.push('');
    }
    if (enc.points.length) {
      lines.push('✨ 今日鼓励与亮点：');
      enc.points.forEach(function (p) { lines.push('  ' + p); });
      lines.push('');
    }
    lines.push('💬 ' + enc.lead);
    lines.push(enc.nextTip);
    return lines.join('\n');
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast('已复制' + label + '，可直接粘贴分享！');
      }, function () { fallbackCopy(text, label); });
    } else {
      fallbackCopy(text, label);
    }
  }
  function fallbackCopy(text, label) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('已复制' + label + '！'); } catch (e) { toast('复制失败，请手动选中复制'); }
    document.body.removeChild(ta);
  }

  function renderTopKPIs(log) {
    var todayKey = S.dateKey(new Date());
    var todaySec = S.dayTotalSec(log.days[todayKey]);
    var streak = S.getStreak(log);

    // 本周累计
    var mon = getMondayOfWeek(0);
    var weekSec = 0;
    for (var i = 0; i < 7; i++) {
      var d = new Date(mon);
      d.setDate(mon.getDate() + i);
      weekSec += S.dayTotalSec(log.days[S.dateKey(d)]);
    }

    // 历史累计
    var totalSec = 0, activeDays = 0;
    Object.keys(log.days || {}).forEach(function (k) {
      var sec = S.dayTotalSec(log.days[k]);
      totalSec += sec;
      if (sec >= 10 || Object.keys((log.days[k] && log.days[k].items) || {}).length > 0) activeDays++;
    });

    document.getElementById('st-streak').textContent = streak + ' 天';
    document.getElementById('st-today').textContent = S.formatMin(todaySec);
    document.getElementById('st-week').textContent = S.formatMin(weekSec);
    document.getElementById('st-total').textContent = S.formatMin(totalSec);
    document.getElementById('st-days').textContent = activeDays + ' 天';
  }

  function renderDaily(log) {
    var dk = state.date;
    var day = log.days[dk];
    var sum = summarizeDay(day);
    var streak = S.getStreak(log);
    var enc = buildDailyEncouragement(dk, sum, streak);
    var todayKey = S.dateKey(new Date());

    var h = '';
    h += '<div class="date-nav no-print">';
    h += '<button class="btn sm" id="d-prev">← 前一天</button>';
    h += '<input type="date" id="d-pick" value="' + esc(dk) + '" max="' + esc(todayKey) + '">';
    h += '<button class="btn sm" id="d-next"' + (dk >= todayKey ? ' disabled style="opacity:.45;cursor:not-allowed"' : '') + '>后一天 →</button>';
    if (dk !== todayKey) h += '<button class="btn sm" id="d-today">回到今天</button>';
    h += '<div class="sp">' +
         '<button class="btn sm primary" id="btn-copy-daily">📋 复制鼓励日报</button>' +
         '<button class="btn sm" onclick="window.print()">🖨️ 打印 / 存 PDF</button>' +
         '</div></div>';

    h += '<div class="enc-card">';
    h += '<div class="enc-badge">' + esc(enc.badge) + ' · ' + esc(formatDateCN(dk)) + '</div>';
    h += '<h2>' + esc(enc.headline) + '</h2>';
    h += '<p class="enc-lead">' + esc(enc.lead) + '</p>';
    if (enc.points.length) {
      h += '<ul class="enc-points">' + enc.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>';
    }
    if (enc.nextTip) h += '<div class="enc-next">' + esc(enc.nextTip) + '</div>';
    h += '</div>';

    // 时长构成条
    var tot = Math.max(1, sum.totalSec);
    var pQb = Math.round(sum.qbSec / tot * 100);
    var pWs = Math.round(sum.wsSec / tot * 100);
    var pVb = sum.totalSec > 0 ? Math.max(0, 100 - pQb - pWs) : 0;

    h += '<div class="split-bar-wrap">';
    h += '<h3>⏱ 今日学习时长分布（共 ' + esc(S.formatMin(sum.totalSec)) + (sum.firstAt ? (' · ' + esc(sum.firstAt) + ' – ' + esc(sum.lastAt)) : '') + '）</h3>';
    h += '<div class="split-bar">' +
         '<div class="seg-qb" style="width:' + (sum.totalSec ? pQb : 0) + '%"></div>' +
         '<div class="seg-ws" style="width:' + (sum.totalSec ? pWs : 0) + '%"></div>' +
         '<div class="seg-vb" style="width:' + (sum.totalSec ? pVb : 0) + '%"></div>' +
         '</div>';
    h += '<div class="split-legend">' +
         '<span><i style="background:#2563eb"></i>🎯 题库刷题：<b>' + esc(S.formatMin(sum.qbSec)) + '</b></span>' +
         '<span><i style="background:#0d9488"></i>📝 工作纸学习：<b>' + esc(S.formatMin(sum.wsSec)) + '</b></span>' +
         '<span><i style="background:#f59e0b"></i>📖 词汇复习：<b>' + esc(S.formatMin(sum.vocabSec)) + '</b></span>' +
         '</div></div>';

    // 学习内容明细
    h += '<div class="panel" style="margin-top:0">';
    h += '<h2>📌 ' + (dk === todayKey ? '今天' : esc(dk)) + '学了哪些内容</h2>';
    if (!sum.items.length) {
      h += '<div class="empty-box">这一天还没有打开任何章节或工作纸。<br>去 <a href="index.html">总控台</a> 选一章开始学习，系统会自动帮你记录！</div>';
    } else {
      h += '<div class="item-list">';
      sum.items.forEach(function (it) {
        var tagCls = it.kind === 'ws' ? 'ws' : (it.kind === 'vocab' ? 'vocab' : 'qb');
        var tagTxt = it.kind==='exam'?'期末复习':it.kind === 'ws' ? '📝 工作纸' : (it.kind === 'vocab' ? '📖 词汇' : '🎯 题库');
        var href = it.href || 'index.html';
        h += '<a class="log-item" href="' + esc(href) + '">';
        h += '<span class="li-tag ' + tagCls + '">' + tagTxt + '</span>';
        h += '<div class="li-info"><b>' + esc(it.chTitle || it.ch) + '</b><span>' + esc(it.bookTitle || '') + '</span></div>';
        h += '<div class="li-metrics">';
        if (it.sec > 0) h += '<span class="li-pill">⏱ ' + esc(S.formatMin(it.sec)) + '</span>';
        if (it.kind === 'qb') {
          if ((it.doneCodes || []).length) h += '<span class="li-pill">已练 ' + it.doneCodes.length + ' 题</span>';
          if ((it.okCodes || []).length) h += '<span class="li-pill ok">会做 ' + it.okCodes.length + '</span>';
          if ((it.failCodes || []).length) h += '<span class="li-pill no">还不会 ' + it.failCodes.length + '</span>';
        } else if (it.kind === 'ws') {
          if (it.wsFilled > 0) h += '<span class="li-pill ok">已填 ' + it.wsFilled + (it.wsTotal ? ('/' + it.wsTotal) : '') + ' 空</span>';
          if (it.wsChecked > 0) h += '<span class="li-pill">核对 ' + it.wsCorrect + '/' + it.wsChecked + '</span>';
        }
        h += '</div></a>';
      });
      h += '</div>';
    }
    if (sum.words.length) {
      h += '<div style="margin-top:16px"><b style="font-size:13.5px">📖 当日新收生词（' + sum.words.length + ' 个）</b><div class="word-chips">';
      sum.words.forEach(function (w) {
        var hit = MB.lookup(w);
        h += '<span class="word-chip">' + esc(w) + (hit ? (' · ' + esc(hit[0])) : '') + '</span>';
      });
      h += '</div></div>';
    }
    h += '</div>';

    var host = document.getElementById('view-daily');
    host.innerHTML = h;

    document.getElementById('d-prev').addEventListener('click', function () { state.date = shiftDate(state.date, -1); renderAll(); });
    var dn = document.getElementById('d-next');
    if (dn && !dn.disabled) dn.addEventListener('click', function () { state.date = shiftDate(state.date, 1); renderAll(); });
    var dt = document.getElementById('d-today');
    if (dt) dt.addEventListener('click', function () { state.date = S.dateKey(new Date()); renderAll(); });
    document.getElementById('d-pick').addEventListener('change', function () {
      if (this.value) { state.date = this.value; renderAll(); }
    });
    document.getElementById('btn-copy-daily').addEventListener('click', function () {
      copyText(buildDailyCopyText(dk, sum, enc, streak), '鼓励日报');
    });
  }

  function renderWeekly(log) {
    var mon = getMondayOfWeek(state.weekOffset);
    var sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    var wkTitle = (mon.getMonth() + 1) + '/' + mon.getDate() + ' – ' + (sun.getMonth() + 1) + '/' + sun.getDate();
    var todayKey = S.dateKey(new Date());

    var dayRows = [];
    var totSec = 0, qbSec = 0, wsSec = 0, vbSec = 0;
    var activeDays = 0, bestDay = null;
    var mergedItems = {};
    var doneSet = {}, okSet = {}, failSet = {}, wordsSet = {};
    var totalWsFilled = 0;

    for (var i = 0; i < 7; i++) {
      var d = new Date(mon);
      d.setDate(mon.getDate() + i);
      var dk = S.dateKey(d);
      var sum = summarizeDay(log.days[dk]);
      dayRows.push({ dk: dk, d: d, sum: sum });
      totSec += sum.totalSec; qbSec += sum.qbSec; wsSec += sum.wsSec; vbSec += sum.vocabSec;
      if (sum.totalSec >= 10 || sum.items.length > 0) {
        activeDays++;
        if (!bestDay || sum.totalSec > bestDay.sum.totalSec) bestDay = { dk: dk, d: d, sum: sum };
      }
      sum.words.forEach(function (w) { wordsSet[w] = 1; });
      sum.items.forEach(function (it) {
        if (!mergedItems[it.id]) {
          mergedItems[it.id] = {
            id: it.id, kind: it.kind, bookTitle: it.bookTitle, chTitle: it.chTitle, href: it.href,
            sec: 0, doneSet: {}, okSet: {}, failSet: {}, wsFilled: 0, wsTotal: it.wsTotal || 0
          };
        }
        var mi = mergedItems[it.id];
        mi.sec += (it.sec || 0);
        (it.doneCodes || []).forEach(function (c) { mi.doneSet[c] = 1; doneSet[c] = 1; });
        (it.okCodes || []).forEach(function (c) { mi.okSet[c] = 1; okSet[c] = 1; });
        (it.failCodes || []).forEach(function (c) { mi.failSet[c] = 1; failSet[c] = 1; });
        if (it.wsFilled > mi.wsFilled) mi.wsFilled = it.wsFilled;
        if (it.wsTotal > mi.wsTotal) mi.wsTotal = it.wsTotal;
      });
    }

    var itemList = Object.keys(mergedItems).map(function (k) {
      var mi = mergedItems[k];
      if (mi.kind === 'ws') totalWsFilled += mi.wsFilled;
      return mi;
    });
    itemList.sort(function (a, b) { return b.sec - a.sec; });

    var wkDone = Object.keys(doneSet).length;
    var wkOk = Object.keys(okSet).length;
    var wkFail = Object.keys(failSet).length;
    var wkWords = Object.keys(wordsSet).length;
    var maxDaySec = Math.max.apply(null, dayRows.map(function (r) { return r.sum.totalSec; }).concat([60]));

    // 鼓励式周报评语
    var wkBadge, wkHead, wkLead, wkPoints = [], wkNext = '';
    if (activeDays === 0) {
      wkBadge = state.weekOffset === 0 ? '🌱 新的一周开启' : '🌙 静谧的一周';
      wkHead = state.weekOffset === 0 ? '本周还没有学习记录，现在就是最好的起步点！' : '这一周没有记录到学习足迹';
      wkLead = '不需要一下子计划宏大目标，先挑一个最想弄懂的物理章节，填几道工作纸填空或做 5 道选择题，本周的柱状图就会立刻亮起来！';
      wkNext = '💡 本周小目标：哪怕每周打卡 3 天、每次 15 分钟，一个学期也能稳稳刷透好几册！';
    } else {
      if (activeDays >= 5 || totSec >= 10800) {
        wkBadge = '🌟 超燃自律周';
        wkHead = '本周太稳了！打卡 ' + activeDays + '/7 天，累计专注 ' + S.formatMin(totSec) + '！';
        wkLead = '持续一周保持这样的学习密度非常了不起！你正在把 HKDSE 物理从“背公式”变成真正的肌肉记忆和直觉，继续保持这份从容和自信！';
      } else if (activeDays >= 3 || totSec >= 3600) {
        wkBadge = '✨ 稳步跃升周';
        wkHead = '很棒的一周！打卡 ' + activeDays + '/7 天，有效学习 ' + S.formatMin(totSec) + '！';
        wkLead = '你这周交出了一份非常扎实的答卷。每一次认真看完解析、填完工作纸，都是在给未来的考场多攒一分底气！';
      } else {
        wkBadge = '🌱 轻量蓄力周';
        wkHead = '本周打卡 ' + activeDays + ' 天，累计投入 ' + S.formatMin(totSec) + '，节奏不断线！';
        wkLead = '再忙也没有完全放下物理，这份“随时捡得起来”的习惯非常珍贵。下周可以试着多安排 1–2 次 15 分钟的小冲刺！';
      }

      if (bestDay) {
        wkPoints.push('🏅 本周巅峰日：' + WEEKDAYS[bestDay.d.getDay()] + '（' + bestDay.dk + '）专注投入了 ' + S.formatMin(bestDay.sum.totalSec) + '！');
      }
      if (itemList.length) {
        var topFocus = itemList.slice(0, 3).map(function (it) {
          return (it.bookTitle ? ('《' + it.bookTitle + '》') : '') + it.chTitle;
        }).join('、');
        wkPoints.push('📚 本周共推进 ' + itemList.length + ' 个章节模块，最专注的是 ' + topFocus + '。');
      }
      if (wkDone > 0) {
        var wkRate = Math.round(wkOk / wkDone * 100);
        wkPoints.push('🎯 本周累计刷题 ' + wkDone + ' 道，掌握 ' + wkOk + ' 道（掌握率 ' + wkRate + '%）' + (wkFail ? ('，标注待攻克 ' + wkFail + ' 题') : '') + '。');
      }
      if (totalWsFilled > 0) {
        wkPoints.push('📝 本周互动工作纸累计完成 ' + totalWsFilled + ' 处概念填空，基础概念扎实在线！');
      }
      if (wkWords > 0) {
        wkPoints.push('📖 本周新收集 ' + wkWords + ' 个物理关键词入生词本，双语切换越来越游刃有余！');
      }

      wkNext = wkFail > 0
        ? ('💡 下周微建议：把本周标出的 ' + wkFail + ' 道「还不会」复盘一遍，再推进 1–2 个新章节，效率最高！')
        : ('💡 下周微建议：继续保持「先工作纸理顺概念 → 再刷对应章节题库」的黄金组合，稳扎稳打！');
    }

    var h = '';
    h += '<div class="date-nav no-print">';
    h += '<button class="btn sm" id="w-prev">← 上一周</button>';
    h += '<span class="wk-label">' + (state.weekOffset === 0 ? '本周 · ' : '') + esc(wkTitle) + '</span>';
    h += '<button class="btn sm" id="w-next"' + (state.weekOffset >= 0 ? ' disabled style="opacity:.45;cursor:not-allowed"' : '') + '>下一周 →</button>';
    if (state.weekOffset !== 0) h += '<button class="btn sm" id="w-now">回到本周</button>';
    h += '<div class="sp">' +
         '<button class="btn sm primary" id="btn-copy-weekly">📋 复制鼓励周报</button>' +
         '<button class="btn sm" onclick="window.print()">🖨️ 打印 / 存 PDF</button>' +
         '</div></div>';

    h += '<div class="enc-card">';
    h += '<div class="enc-badge">' + esc(wkBadge) + ' · ' + esc(wkTitle) + '</div>';
    h += '<h2>' + esc(wkHead) + '</h2>';
    h += '<p class="enc-lead">' + esc(wkLead) + '</p>';
    if (wkPoints.length) {
      h += '<ul class="enc-points">' + wkPoints.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>';
    }
    if (wkNext) h += '<div class="enc-next">' + esc(wkNext) + '</div>';
    h += '</div>';

    // 7天柱状图
    h += '<div class="split-bar-wrap">';
    h += '<h3>📊 本周每日学习时长（点击任意一天可查看当日日报）</h3>';
    h += '<div class="wk-chart">';
    dayRows.forEach(function (r) {
      var s = r.sum;
      var hQb = s.qbSec ? Math.max(4, Math.round(s.qbSec / maxDaySec * 124)) : 0;
      var hWs = s.wsSec ? Math.max(4, Math.round(s.wsSec / maxDaySec * 124)) : 0;
      var hVb = s.vocabSec ? Math.max(4, Math.round(s.vocabSec / maxDaySec * 124)) : 0;
      var sumH = hQb + hWs + hVb;
      if (sumH > 128) {
        var k = 128 / sumH;
        hQb = Math.round(hQb * k); hWs = Math.round(hWs * k); hVb = Math.round(hVb * k);
      }
      var isToday = r.dk === todayKey;
      h += '<div class="wk-col' + (isToday ? ' today' : '') + '" data-jump-day="' + esc(r.dk) + '" title="' + esc(r.dk + ' · ' + S.formatMin(s.totalSec)) + '">';
      h += '<div class="wk-val">' + (s.totalSec ? esc(S.formatShort(s.totalSec)) : '') + '</div>';
      h += '<div class="wk-bar-track">' +
           '<div class="b-qb" style="height:' + hQb + 'px"></div>' +
           '<div class="b-ws" style="height:' + hWs + 'px"></div>' +
           '<div class="b-vb" style="height:' + hVb + 'px"></div>' +
           '</div>';
      h += '<div class="wk-day">' + WEEKDAYS[r.d.getDay()] + '<small>' + (r.d.getMonth() + 1) + '/' + r.d.getDate() + '</small></div>';
      h += '</div>';
    });
    h += '</div>';
    h += '<div class="split-legend">' +
         '<span><i style="background:#2563eb"></i>🎯 题库刷题：<b>' + esc(S.formatMin(qbSec)) + '</b></span>' +
         '<span><i style="background:#0d9488"></i>📝 工作纸学习：<b>' + esc(S.formatMin(wsSec)) + '</b></span>' +
         '<span><i style="background:#f59e0b"></i>📖 词汇复习：<b>' + esc(S.formatMin(vbSec)) + '</b></span>' +
         '</div></div>';

    // 本周覆盖章节列表
    h += '<div class="panel" style="margin-top:0">';
    h += '<h2>📌 本周学习章节汇总（共 ' + itemList.length + ' 项）</h2>';
    if (!itemList.length) {
      h += '<div class="empty-box">这一周暂时没有章节记录。</div>';
    } else {
      h += '<div class="item-list">';
      itemList.forEach(function (it) {
        var tagCls = it.kind === 'ws' ? 'ws' : (it.kind === 'vocab' ? 'vocab' : 'qb');
        var tagTxt = it.kind==='exam'?'期末复习':it.kind === 'ws' ? '📝 工作纸' : (it.kind === 'vocab' ? '📖 词汇' : '🎯 题库');
        var dCnt = Object.keys(it.doneSet).length;
        var oCnt = Object.keys(it.okSet).length;
        h += '<a class="log-item" href="' + esc(it.href || 'index.html') + '">';
        h += '<span class="li-tag ' + tagCls + '">' + tagTxt + '</span>';
        h += '<div class="li-info"><b>' + esc(it.chTitle) + '</b><span>' + esc(it.bookTitle || '') + '</span></div>';
        h += '<div class="li-metrics">';
        if (it.sec) h += '<span class="li-pill">⏱ ' + esc(S.formatMin(it.sec)) + '</span>';
        if (it.kind === 'qb' && dCnt) h += '<span class="li-pill ok">练 ' + dCnt + ' 题 · 会做 ' + oCnt + '</span>';
        if (it.kind === 'ws' && it.wsFilled) h += '<span class="li-pill ok">填 ' + it.wsFilled + (it.wsTotal ? ('/' + it.wsTotal) : '') + ' 空</span>';
        h += '</div></a>';
      });
      h += '</div>';
    }
    h += '</div>';

    var host = document.getElementById('view-weekly');
    host.innerHTML = h;

    document.getElementById('w-prev').addEventListener('click', function () { state.weekOffset--; renderAll(); });
    var wn = document.getElementById('w-next');
    if (wn && !wn.disabled) wn.addEventListener('click', function () { state.weekOffset++; renderAll(); });
    var wnow = document.getElementById('w-now');
    if (wnow) wnow.addEventListener('click', function () { state.weekOffset = 0; renderAll(); });

    host.querySelectorAll('.wk-col[data-jump-day]').forEach(function (col) {
      col.addEventListener('click', function () {
        state.date = col.getAttribute('data-jump-day');
        switchTab('daily');
      });
    });

    document.getElementById('btn-copy-weekly').addEventListener('click', function () {
      var lines = [];
      lines.push('📘 HKDSE 牛津物理 · 学习周报（' + wkTitle + '）');
      lines.push('━━━━━━━━━━━━━━━━━━');
      lines.push(wkBadge + '  ' + wkHead);
      lines.push('');
      lines.push('⏱ 本周总时长：' + S.formatMin(totSec) + '（打卡 ' + activeDays + '/7 天）');
      lines.push('  · 🎯 题库刷题：' + S.formatMin(qbSec) + (wkDone ? (' · 练 ' + wkDone + ' 题 / 会做 ' + wkOk) : ''));
      lines.push('  · 📝 工作纸学习：' + S.formatMin(wsSec) + (totalWsFilled ? (' · 填 ' + totalWsFilled + ' 空') : ''));
      if (vbSec || wkWords) lines.push('  · 📖 词汇复习：' + S.formatMin(vbSec) + (wkWords ? (' · 新收 ' + wkWords + ' 词') : ''));
      lines.push('');
      if (wkPoints.length) {
        lines.push('✨ 本周亮点：');
        wkPoints.forEach(function (p) { lines.push('  ' + p); });
        lines.push('');
      }
      lines.push('💬 ' + wkLead);
      lines.push(wkNext);
      copyText(lines.join('\n'), '鼓励周报');
    });
  }

  function renderHistory(log) {
    // 近 12 周（84 天）热力图
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    // 对齐到包含今天的最后一周周六/周日，往前推 12 周
    var start = new Date(today);
    start.setDate(today.getDate() - 83 - today.getDay());

    var cells = '';
    var cur = new Date(start);
    while (cur <= today) {
      var dk = S.dateKey(cur);
      var sec = S.dayTotalSec(log.days[dk]);
      var mins = Math.round(sec / 60);
      var lv = mins >= 80 ? 'lv4' : (mins >= 40 ? 'lv3' : (mins >= 15 ? 'lv2' : (sec > 0 ? 'lv1' : '')));
      cells += '<button type="button" class="hm-cell ' + lv + '" data-jump-day="' + esc(dk) + '" title="' + esc(dk + ' · ' + S.formatMin(sec)) + '"></button>';
      cur.setDate(cur.getDate() + 1);
    }

    var activeKeys = Object.keys(log.days || {}).filter(function (k) {
      var d = log.days[k];
      return S.dayTotalSec(d) > 0 || Object.keys((d && d.items) || {}).length > 0;
    }).sort().reverse();

    var h = '';
    h += '<div class="split-bar-wrap">';
    h += '<h3>🗓️ 近 12 周学习热力图（点击任意格子查看当天日报）</h3>';
    h += '<div class="hm-wrap"><div class="hm-grid">' + cells + '</div></div>';
    h += '<div class="hm-legend">少 <span class="sq" style="background:#ebedf0"></span><span class="sq" style="background:#bbf7d0"></span><span class="sq" style="background:#5eead4"></span><span class="sq" style="background:#38bdf8"></span><span class="sq" style="background:#2563eb"></span> 多</div>';
    h += '</div>';

    h += '<div class="panel" style="margin-top:0">';
    h += '<h2>📖 历史打卡日历（共 ' + activeKeys.length + ' 天）</h2>';
    if (!activeKeys.length) {
      h += '<div class="empty-box">还没有历史学习记录。打开任意工作纸或题库开始学习，每一天的足迹都会保存在这里！</div>';
    } else {
      h += '<div class="item-list">';
      activeKeys.forEach(function (dk) {
        var sum = summarizeDay(log.days[dk]);
        h += '<div class="hist-day" data-jump-day="' + esc(dk) + '">';
        h += '<div class="hd-head"><b>' + esc(formatDateCN(dk)) + '</b>' +
             (sum.firstAt ? ('<span class="hd-time">' + esc(sum.firstAt) + ' – ' + esc(sum.lastAt) + '</span>') : '') +
             '<span class="hd-dur">⏱ ' + esc(S.formatMin(sum.totalSec)) + '</span></div>';
        h += '<div class="hd-tags">';
        sum.items.slice(0, 6).forEach(function (it) {
          var cls = it.kind === 'ws' ? 'ws' : (it.kind === 'qb' ? 'qb' : '');
          h += '<span class="hd-tag ' + cls + '">' + (it.kind === 'ws' ? '📝 ' : '🎯 ') + esc(it.chTitle) + '</span>';
        });
        if (sum.items.length > 6) h += '<span class="hd-tag">+' + (sum.items.length - 6) + ' 项</span>';
        h += '</div></div>';
      });
      h += '</div>';
    }
    h += '</div>';

    var host = document.getElementById('view-history');
    host.innerHTML = h;
    host.querySelectorAll('[data-jump-day]').forEach(function (el) {
      el.addEventListener('click', function () {
        state.date = el.getAttribute('data-jump-day');
        switchTab('daily');
      });
    });
  }

  function switchTab(tab) {
    state.tab = tab;
    document.querySelectorAll('.rep-tabs button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === tab);
    });
    document.getElementById('view-daily').classList.toggle('hidden', tab !== 'daily');
    document.getElementById('view-weekly').classList.toggle('hidden', tab !== 'weekly');
    document.getElementById('view-history').classList.toggle('hidden', tab !== 'history');
    renderAll();
  }

  function renderAll() {
    var log = S.loadLog();
    renderTopKPIs(log);
    if (state.tab === 'daily') renderDaily(log);
    else if (state.tab === 'weekly') renderWeekly(log);
    else renderHistory(log);
  }

  function bindBackup() {
    var B = window.PHY_BACKUP;
    document.getElementById('btn-export').addEventListener('click', function () {
      if (B) {
        B.exportJSON();
        toast('已导出全量进度备份 JSON（含星墨旅人存档）！');
        return;
      }
      var dump = { exportedAt: new Date().toISOString(), keys: {} };
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k === 'hkdse_phy_studylog_v1' || k === 'inkEightCh1' || ['f5_phy_pp_lang_v1','f5_phy_pp_bi_checklist_v1','f5_phy_p1_mastery_v2','f5_phy_p1_verify_v1','f5_phy_exam22','mechbank.v2'].includes(k) || k.indexOf('hkdse_b4_ws_') === 0) {
          dump.keys[k] = localStorage.getItem(k);
        }
      }
      var blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'cindyphy-backup-' + S.dateKey(new Date()) + '.json';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      toast('已导出完整学习备份 JSON！');
    });

    document.getElementById('inp-import').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      this.value = '';
      var reader = new FileReader();
      reader.onload = function () {
        try {
          if (B) {
            var parsed = B.parseBackupText(reader.result);
            B.openModal({ initialParsed: parsed });
            return;
          }
          var obj = JSON.parse(reader.result);
          if (!obj || !obj.keys || typeof obj.keys !== 'object') throw new Error('bad format');
          if (!confirm('确认导入备份？这将合并/覆盖本机现有的学习时长、刷题记录、工作纸填空和星墨旅人存档。')) return;
          Object.keys(obj.keys).forEach(function (k) {
            if (k === 'hkdse_phy_studylog_v1' || k === 'inkEightCh1' || ['f5_phy_pp_lang_v1','f5_phy_pp_bi_checklist_v1','f5_phy_p1_mastery_v2','f5_phy_p1_verify_v1','f5_phy_exam22','mechbank.v2'].includes(k) || k.indexOf('hkdse_b4_ws_') === 0) {
              localStorage.setItem(k, obj.keys[k]);
            }
          });
          toast('备份已成功恢复！');
          setTimeout(function () { location.reload(); }, 600);
        } catch (e) {
          alert('备份文件格式不正确：' + (e && e.message ? e.message : '请选择本网站导出的 JSON 备份文件。'));
        }
      };
      reader.readAsText(f);
    });

    var mgrBtn = document.getElementById('btn-backup-mgr');
    if (mgrBtn && B) {
      mgrBtn.addEventListener('click', function () { B.openModal(); });
    }

    document.getElementById('btn-clear-log').addEventListener('click', function () {
      if (!confirm('确定要清空学习时长和日报/周报记录吗？（题库刷题进度、工作纸填空和星墨旅人存档会保留）')) return;
      localStorage.removeItem(S.LOG_KEY);
      toast('已清空学习时长记录');
      renderAll();
    });
  }

  function boot() {
    var qs = new URLSearchParams(location.search);
    if (qs.get('tab') === 'weekly' || qs.get('tab') === 'history') state.tab = qs.get('tab');
    if (qs.get('date') && /^\d{4}-\d{2}-\d{2}$/.test(qs.get('date'))) state.date = qs.get('date');

    document.querySelectorAll('.rep-tabs button').forEach(function (b) {
      b.addEventListener('click', function () { switchTab(b.getAttribute('data-tab')); });
    });
    bindBackup();
    switchTab(state.tab);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
