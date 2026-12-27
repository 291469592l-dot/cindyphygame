// 总首页（全 9 册 · 课堂工作纸 × 题库双轨总控台）
(function(){
  var MB = window.MB;
  var BOOKS = window.BOOKS || [];
  function esc(s){ return MB.esc(s); }

  var expanded = {};

  function bookStats(book){
    var total = 0, done = 0, ok = 0, fail = 0;
    var wsTotalCh = 0, wsStartedCh = 0, wsFilled = 0, wsBlanks = 0;
    (book.chapters || []).forEach(function(ch){
      var p = MB.progressOfCodes(ch.codes);
      total += p.total; done += p.done; ok += p.ok; fail += p.fail;
      if (ch.ws){
        wsTotalCh++;
        var ws = MB.wsStats(ch.wsKey);
        if (ws && ws.started){
          wsStartedCh++;
          wsFilled += ws.filled;
          wsBlanks += ws.total;
        }
      }
    });
    return {
      total: total, done: done, ok: ok, fail: fail,
      wsTotalCh: wsTotalCh, wsStartedCh: wsStartedCh, wsFilled: wsFilled, wsBlanks: wsBlanks
    };
  }

  function renderBookCard(book){
    var p = bookStats(book);
    var qbPct = p.total ? Math.round(p.done / p.total * 100) : 0;
    var wsPct = p.wsTotalCh ? Math.round(p.wsStartedCh / p.wsTotalCh * 100) : 0;
    var isOpen = !!expanded[book.id];
    var wsHref = 'worksheets/index.html' + (book.wsAnchor || '');

    var h = '';
    h += '<div class="book-card' + (isOpen ? ' open' : '') + '" style="--bk:' + book.color + ';--bk-soft:' + book.soft + '">';
    h += '<a class="book-main" href="books/' + esc(book.id) + '/index.html">';
    h += '<div class="book-top"><span class="book-tag">' + esc(book.badge) + '</span>' +
         '<span class="book-chcnt">' + p.wsTotalCh + ' 章工作纸 · ' + p.total + ' 题</span></div>';
    h += '<h3>' + esc(book.title) + '</h3>';
    h += '<div class="sub">' + esc(book.en) + '</div>';
    h += '<p class="book-desc">' + esc(book.desc) + '</p>';

    h += '<div class="dual-meters">';
    h += '<div class="dm-row"><div class="dm-lbl"><span>🎯 题库：' + (p.done ? ('已练 ' + p.done + '/' + p.total + ' · 会做 ' + p.ok) : ('共 ' + p.total + ' 题')) + '</span><span>' + qbPct + '%</span></div>' +
         '<div class="meter"><i style="width:' + qbPct + '%;background:' + book.color + '"></i></div></div>';
    h += '<div class="dm-row"><div class="dm-lbl"><span>📝 工作纸：' + (p.wsStartedCh ? ('已开 ' + p.wsStartedCh + '/' + p.wsTotalCh + ' 章 · 填 ' + p.wsFilled + ' 空') : (p.wsTotalCh + ' 章互动讲义')) + '</span><span>' + (p.wsStartedCh ? (wsPct + '%') : '未开始') + '</span></div>' +
         '<div class="meter"><i style="width:' + wsPct + '%;background:#0d9488"></i></div></div>';
    h += '</div>';
    h += '</a>';

    h += '<div class="book-actions">' +
         '<a class="btn sm primary" style="background:' + book.color + ';border-color:' + book.color + '" href="books/' + esc(book.id) + '/index.html">🎯 题库</a>' +
         '<a class="btn sm ws-btn" href="' + esc(wsHref) + '">📝 工作纸</a>' +
         '<button class="btn sm toggle-chs" type="button" data-book="' + esc(book.id) + '">' +
           (isOpen ? '收起 ▴' : '章节 (' + book.chapters.length + ') ▾') + '</button>' +
         '</div>';

    h += '<div class="ch-drawer">';
    (book.chapters || []).forEach(function(ch){
      var cp = MB.progressOfCodes(ch.codes);
      var ws = ch.ws ? MB.wsStats(ch.wsKey) : null;
      h += '<div class="ch-row">';
      h += '<a class="ch-pill" href="books/' + esc(book.id) + '/' + esc(ch.ch) + '.html">' +
           '<span class="cno">Ch ' + parseInt(ch.no, 10) + '</span>' +
           '<span class="cname">' + esc(ch.cn) + '</span>' +
           '<span class="cmeta">' + (cp.done ? (cp.done + '/' + cp.total) : (cp.total + '题')) + '</span></a>';
      if (ch.ws){
        h += '<a class="ch-ws-pill' + (ws && ws.started ? ' active' : '') + '" href="worksheets/' + esc(ch.ws) + '" title="打开《' + esc(ch.cn) + '》互动课堂工作纸">📝' +
             (ws && ws.started ? (' ' + ws.pct + '%') : ' 工作纸') + '</a>';
      }
      h += '</div>';
    });
    h += '</div></div>';
    return h;
  }

  function render(){
    var allTotal = 0, allDone = 0, allOk = 0, allWsCh = 0, allWsStarted = 0;
    var compHtml = '', elecHtml = '';
    BOOKS.forEach(function(book){
      var p = bookStats(book);
      allTotal += p.total; allDone += p.done; allOk += p.ok;
      allWsCh += p.wsTotalCh; allWsStarted += p.wsStartedCh;
      if (book.group === 'elective') elecHtml += renderBookCard(book);
      else compHtml += renderBookCard(book);
    });
    document.getElementById('grid-compulsory').innerHTML = compHtml;
    document.getElementById('grid-elective').innerHTML = elecHtml;

    document.getElementById('kpi-total').textContent = allTotal;
    document.getElementById('kpi-done').textContent = allDone;
    document.getElementById('kpi-ok').textContent = allOk;
    var wsEl = document.getElementById('kpi-ws');
    if (wsEl) wsEl.textContent = allWsStarted + ' / ' + allWsCh;
    if (window.STUDY) {
      var stLog = window.STUDY.loadLog();
      var todaySec = window.STUDY.dayTotalSec(stLog.days[window.STUDY.dateKey(new Date())]);
      var streak = window.STUDY.getStreak(stLog);
      var stEl = document.getElementById('kpi-study');
      var skEl = document.getElementById('kpi-streak');
      if (stEl) stEl.textContent = window.STUDY.formatMin(todaySec);
      if (skEl) skEl.textContent = (streak > 0 ? ('连续打卡 ' + streak + ' 天 · 日报 →') : '今日学习 · 查看日报 →');
    }
    document.getElementById('kpi-wb').textContent = Object.keys(MB.store.wb || {}).length;

    document.querySelectorAll('.toggle-chs').forEach(function(btn){
      btn.addEventListener('click', function(){
        var id = btn.getAttribute('data-book');
        expanded[id] = !expanded[id];
        render();
      });
    });
  }

  function renderSearch(q){
    var box = document.getElementById('search-results');
    var v = (q || '').trim().toLowerCase();
    if (!v){ box.innerHTML = ''; box.classList.add('hidden'); return; }
    var hits = [];
    BOOKS.forEach(function(b){
      (b.chapters || []).forEach(function(ch){
        var hay = (b.title + ' ' + b.en + ' ' + b.badge + ' ' + b.desc + ' ' + ch.cn + ' ' + ch.en + ' ' + (ch.tag || '')).toLowerCase();
        if (hay.indexOf(v) >= 0) hits.push({book: b, ch: ch});
      });
    });
    box.classList.remove('hidden');
    if (!hits.length){
      box.innerHTML = '<div class="sr-empty">没有找到与「' + esc(q) + '」匹配的章节。</div>';
      return;
    }
    var h = '<div class="sr-head">找到 ' + hits.length + ' 个相关章节</div><div class="sr-list">';
    hits.forEach(function(it){
      var cp = MB.progressOfCodes(it.ch.codes);
      h += '<div class="sr-row">';
      h += '<a class="sr-item" href="books/' + esc(it.book.id) + '/' + esc(it.ch.ch) + '.html">' +
           '<span class="sr-book" style="color:' + it.book.color + ';background:' + it.book.soft + '">' + esc(it.book.short) + '</span>' +
           '<span class="sr-title">第 ' + parseInt(it.ch.no, 10) + ' 章 · ' + esc(it.ch.cn) + '</span>' +
           '<span class="sr-en">' + esc(it.ch.en) + '</span>' +
           '<span class="sr-cnt">🎯 ' + (cp.done ? (cp.done + '/' + cp.total) : (cp.total + ' 题')) + '</span></a>';
      if (it.ch.ws){
        h += '<a class="ch-ws-pill" href="worksheets/' + esc(it.ch.ws) + '">📝 工作纸</a>';
      }
      h += '</div>';
    });
    h += '</div>';
    box.innerHTML = h;
  }

  function bind(){
    var cur = MB.setting('lang');
    if (cur === undefined){ cur = 1; MB.setting('lang', 1); }
    MB.applyLang(parseInt(cur, 10));
    document.querySelectorAll('.seg button[data-lang]').forEach(function(b){
      b.classList.toggle('on', parseInt(cur, 10) === parseInt(b.getAttribute('data-lang'), 10));
      b.addEventListener('click', function(){
        var v = parseInt(b.getAttribute('data-lang'), 10);
        MB.setting('lang', v);
        document.querySelectorAll('.seg button[data-lang]').forEach(function(x){ x.classList.remove('on'); });
        b.classList.add('on');
        MB.applyLang(v);
      });
    });

    var autoNext = !!MB.setting('autoNext');
    document.querySelectorAll('.seg button[data-autonext]').forEach(function(b){
      b.classList.toggle('on', (b.getAttribute('data-autonext') === '1') === autoNext);
      b.addEventListener('click', function(){
        autoNext = b.getAttribute('data-autonext') === '1';
        MB.setting('autoNext', autoNext);
        document.querySelectorAll('.seg button[data-autonext]').forEach(function(x){
          x.classList.toggle('on', (x.getAttribute('data-autonext') === '1') === autoNext);
        });
      });
    });

    var rb = document.getElementById('random');
    if (rb) rb.addEventListener('click', function(){
      var all = [];
      BOOKS.forEach(function(b){
        (b.chapters || []).forEach(function(ch){ all.push({b: b, ch: ch}); });
      });
      if (!all.length) return;
      var pick = all[Math.floor(Math.random() * all.length)];
      location.href = 'books/' + pick.b.id + '/' + pick.ch.ch + '.html?r=1';
    });

    var toggleAll = document.getElementById('toggle-all-chs');
    if (toggleAll) toggleAll.addEventListener('click', function(){
      var anyClosed = BOOKS.some(function(b){ return !expanded[b.id]; });
      BOOKS.forEach(function(b){ expanded[b.id] = anyClosed; });
      this.textContent = anyClosed ? '收起全部章节' : '展开全部章节';
      render();
    });

    var hs = document.getElementById('homesearch');
    if (hs) hs.addEventListener('input', function(){ renderSearch(this.value); });

    var bkBtn = document.getElementById('btn-backup');
    if (bkBtn && window.PHY_BACKUP) {
      bkBtn.addEventListener('click', function(){ window.PHY_BACKUP.openModal(); });
    }
    var remSlot = document.getElementById('backup-reminder-slot');
    if (remSlot && window.PHY_BACKUP) {
      window.PHY_BACKUP.mountReminder(remSlot);
    }

    var rs = document.getElementById('reset');
    if (rs) rs.addEventListener('click', function(){
      if (!confirm('清空全部 ' + BOOKS.length + ' 册的题库练习记录？（收藏和生词本也会清空；工作纸填空记录将保留）')) return;
      localStorage.removeItem(MB.KEY || 'mechbank.v2');
      location.reload();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ render(); bind(); });
  else { render(); bind(); }
})();
