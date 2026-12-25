// 单册目录页（books/<id>/index.html，集成课堂工作纸双向直达）
(function(){
  var MB = window.MB;
  var BOOKS = window.BOOKS || [];
  var CH = window.CHAPTERS || [];
  var curBookId = window.__BOOK_ID__;
  var curBook = window.CURRENT_BOOK || null;
  function esc(s){ return MB.esc(s); }

  function renderPills(){
    var host = document.getElementById('book-pills');
    if (!host) return;
    host.innerHTML = BOOKS.map(function(b){
      var on = b.id === curBookId;
      return '<a class="book-pill' + (on ? ' on' : '') + '" style="--bk:' + b.color + ';--bk-soft:' + b.soft + '" href="../' + esc(b.id) + '/index.html">' +
             esc(b.short) + '</a>';
    }).join('');
  }

  function injectBookWsBtn(){
    var tr = document.querySelector('.hero .toolrow');
    if (!tr || tr.querySelector('.ws-book-btn') || !curBook) return;
    var a = document.createElement('a');
    a.className = 'btn ws-primary ws-book-btn';
    a.href = '../../worksheets/index.html' + (curBook.wsAnchor || '');
    a.textContent = '📝 本册课堂工作纸';
    tr.insertBefore(a, tr.firstChild);
  }

  function render(){
    renderPills();
    injectBookWsBtn();
    var host = document.getElementById('grid');
    var h = '';
    var allTotal = 0, allDone = 0, allOk = 0;
    CH.forEach(function(ch){
      var p = MB.progressOfCodes(ch.codes);
      allTotal += p.total; allDone += p.done; allOk += p.ok;
      var pct = p.total ? Math.round(p.done / p.total * 100) : 0;
      var ws = ch.ws ? MB.wsStats(ch.wsKey) : null;
      h += '<div class="card ch-dual-card">';
      h += '<a class="ch-card-main" href="' + esc(ch.ch) + '.html">' +
           '<div class="no">第 ' + parseInt(ch.no, 10) + ' 章 · ' + esc(ch.tag) + '</div>' +
           '<h3>' + esc(ch.cn) + '</h3>' +
           '<div class="sub">' + esc(ch.en) + '</div>' +
           '<div class="meter"><i style="width:' + pct + '%"></i></div>' +
           '<div class="foot"><span>共 ' + p.total + ' 题 · ' + esc(MB.LANGS[ch.lang].name) + '</span>' +
           '<span>' + (p.done ? p.done + ' 题已练' : '未开始') + '</span></div></a>';
      h += '<div class="ch-card-actions">' +
           '<a class="btn sm primary" href="' + esc(ch.ch) + '.html">🎯 刷题</a>';
      if (ch.ws){
        h += '<a class="btn sm ws-btn" href="../../worksheets/' + esc(ch.ws) + '">📝 工作纸' +
             (ws && ws.started ? (' (' + ws.pct + '%)') : '') + '</a>';
      }
      h += '</div></div>';
    });
    host.innerHTML = h;
    document.getElementById('kpi-total').textContent = allTotal;
    document.getElementById('kpi-done').textContent = allDone;
    document.getElementById('kpi-ok').textContent = allOk;
    document.getElementById('kpi-wb').textContent = Object.keys(MB.store.wb || {}).length;
  }

  function bind(){
    var cur = MB.setting('lang');
    if (cur === undefined){ MB.setting('lang', 1); }
    MB.applyLang(MB.setting('lang'));
    var rb = document.getElementById('random');
    if (rb) rb.addEventListener('click', function(){
      if (!CH.length) return;
      var ch = CH[Math.floor(Math.random() * CH.length)];
      location.href = ch.ch + '.html?r=1';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ render(); bind(); });
  else { render(); bind(); }
})();
